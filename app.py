from flask import Flask, render_template, request, jsonify, redirect, url_for, session
from werkzeug.utils import secure_filename
from flask_login import LoginManager, login_user, logout_user, login_required, current_user, UserMixin
from authlib.integrations.flask_client import OAuth
from supabase import create_client
import os
import requests
from datetime import datetime
from dotenv import load_dotenv
import uuid

# Load environment variables
load_dotenv()

app = Flask(__name__)

# Configuration
UPLOAD_FOLDER = 'uploads'
ALLOWED_EXTENSIONS = {'pdf', 'doc', 'docx'}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB
SECRET_KEY = os.getenv('SECRET_KEY', 'dev-secret-key-change-in-production')

# Create uploads folder if it doesn't exist
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = MAX_FILE_SIZE
app.config['SECRET_KEY'] = SECRET_KEY

# N8N Webhook URL
WEBHOOK_URL = 'https://sanjaysiva1997.app.n8n.cloud/webhook-test/e5e3fb8d-52ed-4fc4-9202-5459d7c68d22'

# Supabase Configuration
SUPABASE_URL = os.getenv('SUPABASE_URL')
SUPABASE_KEY = os.getenv('SUPABASE_KEY')
SUPABASE_SERVICE_KEY = os.getenv('SUPABASE_SERVICE_KEY', SUPABASE_KEY)

# Initialize Supabase Clients
supabase = None
supabase_admin = None
try:
    if SUPABASE_URL and SUPABASE_KEY:
        # Client for user operations (respects RLS)
        supabase = create_client(SUPABASE_URL, SUPABASE_KEY)
        print(f'✓ Supabase connected successfully')
        
        # Admin client for server-side operations (bypasses RLS)
        supabase_admin = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
        print(f'✓ Supabase admin client initialized')
    else:
        print('⚠ Supabase credentials not found in .env file')
except Exception as e:
    print(f'✗ Error initializing Supabase: {str(e)}')
    import traceback
    traceback.print_exc()

# Google OAuth Configuration
GOOGLE_CLIENT_ID = os.getenv('GOOGLE_CLIENT_ID')
GOOGLE_CLIENT_SECRET = os.getenv('GOOGLE_CLIENT_SECRET')

# Initialize Flask-Login
login_manager = LoginManager()
login_manager.init_app(app)
login_manager.login_view = 'login'

# Initialize OAuth with explicit redirect URI
oauth = OAuth(app)
google = oauth.register(
    name='google',
    client_id=GOOGLE_CLIENT_ID,
    client_secret=GOOGLE_CLIENT_SECRET,
    server_metadata_url='https://accounts.google.com/.well-known/openid-configuration',
    redirect_uri='http://127.0.0.1:3000/callback',
    client_kwargs={'scope': 'openid email profile'}
)


# User model for session management
class User(UserMixin):
    def __init__(self, id, email, name, picture=None):
        self.id = id
        self.email = email
        self.name = name
        self.picture = picture


@login_manager.user_loader
def load_user(user_id):
    # Load user from session
    user_data = session.get('user_data')
    if user_data and user_data.get('id') == user_id:
        return User(user_data['id'], user_data['email'], user_data['name'], user_data.get('picture'))
    return None


def allowed_file(filename):
    """Check if file extension is allowed"""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


@app.route('/login')
def login():
    """Render login page"""
    return render_template('login.html')


@app.route('/auth/google')
def auth_google():
    """Initiate Google OAuth flow"""
    return google.authorize_redirect(redirect_uri='http://127.0.0.1:3000/callback')


@app.route('/callback')
def callback():
    """Handle Google OAuth callback"""
    try:
        token = google.authorize_access_token()
        user_info = token.get('userinfo')
        
        if not user_info:
            return redirect(url_for('login'))
        
        # Extract user information
        google_id = user_info.get('sub')
        email = user_info.get('email')
        name = user_info.get('name')
        picture = user_info.get('picture')
        
        # Generate a consistent UUID from the email for database storage
        user_id = str(uuid.uuid5(uuid.NAMESPACE_DNS, email))
        
        # Create user object with UUID (consistent with database)
        user = User(user_id, email, name, picture)
        
        # Store user in session with UUID
        session['user_data'] = {
            'id': user_id,
            'email': email,
            'name': name,
            'picture': picture
        }
        
        # Login user
        login_user(user)
        
        # Save user to Supabase
        save_user_to_supabase(user_id, email, name, picture)
        
        print(f'User {email} logged in successfully')
        return redirect(url_for('index'))
    
    except Exception as e:
        print(f'OAuth callback error: {str(e)}')
        return redirect(url_for('login'))


@app.route('/logout')
def logout():
    """Logout user"""
    logout_user()
    session.clear()
    return redirect(url_for('login'))


def save_user_to_supabase(user_id, email, name, picture):
    """Save or update user in Supabase users table"""
    try:
        # Check if user exists
        response = supabase_admin.table('users').select('*').eq('id', user_id).execute()
        
        if not response.data:
            # Create new user
            supabase_admin.table('users').insert({
                'id': user_id,
                'email': email,
                'name': name,
                'picture_url': picture,
                'created_at': datetime.now().isoformat()
            }).execute()
            print(f'✓ User {email} created')
        else:
            # Update existing user
            supabase_admin.table('users').update({
                'name': name,
                'picture_url': picture,
                'updated_at': datetime.now().isoformat()
            }).eq('id', user_id).execute()
            print(f'✓ User {email} updated')
    except Exception as e:
        print(f'✗ Error saving user to Supabase: {str(e)}')


def allowed_file(filename):
    """Check if file extension is allowed"""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


@app.route('/')
@login_required
def index():
    """Render the job listings page with jobs from database"""
    try:
        # Fetch all jobs from Supabase
        response = supabase_admin.table('jobs').select('*').eq('is_active', True).order('created_at', desc=True).execute()
        jobs = response.data if response.data else []
        
        # Convert any UUID objects to strings for JSON serialization
        for job in jobs:
            if 'id' in job and not isinstance(job['id'], str):
                job['id'] = str(job['id'])
        
        return render_template('jobs.html', jobs=jobs)
    except Exception as e:
        print(f'Error fetching jobs: {str(e)}')
        import traceback
        traceback.print_exc()
        return render_template('jobs.html', jobs=[])


@app.route('/analysis')
@login_required
def analysis():
    """Render the analysis results page"""
    return render_template('analysis.html')


@app.route('/api/submit-resume', methods=['POST'])
@login_required
def submit_resume():
    """Handle resume submission"""
    try:
        # Get current user info
        user_id = current_user.id
        user_email = current_user.email
        user_name = current_user.name
        
        # Check if all required fields are present
        if 'name' not in request.form or 'email' not in request.form or 'contact' not in request.form:
            return jsonify({
                'success': False,
                'message': 'All fields (name, email, contact) are required'
            }), 400

        if 'resume' not in request.files:
            return jsonify({
                'success': False,
                'message': 'Resume file is required'
            }), 400

        # Get form data
        name = request.form.get('name')
        email = request.form.get('email')
        contact = request.form.get('contact')
        job_id = request.form.get('jobId')
        resume_file = request.files.get('resume')
        
        # Validate that job_id is provided (required)
        if not job_id:
            return jsonify({
                'success': False,
                'message': 'Job ID is required. You must apply through a job listing.'
            }), 400

        # Validate file
        if resume_file.filename == '':
            return jsonify({
                'success': False,
                'message': 'No file selected'
            }), 400

        if not allowed_file(resume_file.filename):
            return jsonify({
                'success': False,
                'message': 'Invalid file type. Only PDF, DOC, and DOCX files are allowed.'
            }), 400

        # Reset file pointer
        resume_file.seek(0)
        
        # Fetch job details from Supabase
        try:
            job_response = supabase_admin.table('jobs').select('*').eq('id', job_id).execute()
            job_details = job_response.data[0] if job_response.data else None
            
            if not job_details:
                return jsonify({
                    'success': False,
                    'message': 'Job listing not found. Please select a valid job.'
                }), 404
        except Exception as e:
            print(f'Error fetching job details: {str(e)}')
            return jsonify({
                'success': False,
                'message': 'Error retrieving job details.'
            }), 500

        # Save resume file to uploads folder
        filename = secure_filename(resume_file.filename)
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S_')
        unique_filename = timestamp + filename
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], unique_filename)
        resume_file.save(filepath)

        # Save application to Supabase
        application_id = str(uuid.uuid4())
        try:
            print(f'DEBUG: user_id = {user_id}')
            print(f'DEBUG: user_id type = {type(user_id)}')
            print(f'DEBUG: job_id = {job_id}')
            
            application_data = {
                'id': application_id,
                'user_id': user_id,
                'job_id': job_id if job_id else None,
                'applicant_name': name,
                'applicant_email': email,
                'applicant_contact': contact,
                'resume_url': filepath,
                'resume_filename': filename,
                'application_status': 'Applied'
            }
            
            print(f'DEBUG: Attempting to insert application with data: {application_data}')
            result = supabase_admin.table('applications').insert(application_data).execute()
            print(f'✓ Application saved to database: {application_id}')
            print(f'DEBUG: Insert result: {result}')
            
            # Also save resume metadata
            try:
                supabase_admin.table('resumes').insert({
                    'id': str(uuid.uuid4()),
                    'user_id': user_id,
                    'application_id': application_id,
                    'file_url': filepath,
                    'file_name': filename,
                    'file_size': os.path.getsize(filepath),
                    'file_type': filename.rsplit('.', 1)[1].lower()
                }).execute()
                print(f'✓ Resume metadata saved to database')
            except Exception as resume_error:
                print(f'Warning: Resume metadata insert failed: {str(resume_error)}')
            
        except Exception as db_error:
            print(f'✗ Database error inserting application: {str(db_error)}')
            import traceback
            traceback.print_exc()
            # Continue even if DB fails, still try N8N webhook

        # Prepare form data with file attachment for N8N webhook
        resume_file.seek(0)
        files = {
            'resume': (filename, resume_file, resume_file.content_type)
        }
        
        data = {
            'name': name,
            'email': email,
            'contact': contact,
            'google_email': user_email,
            'google_name': user_name,
            'job_id': job_id,
            'job_title': job_details.get('title', ''),
            'job_company': job_details.get('company', ''),
            'job_location': job_details.get('location', ''),
            'job_description': job_details.get('description', ''),
            'job_requirements': job_details.get('requirements', []),
            'job_benefits': job_details.get('benefits', []),
            'job_salary': job_details.get('salary', ''),
            'job_type': job_details.get('job_type', ''),
            'submittedAt': datetime.now().isoformat()
        }

        # Send to N8N webhook
        try:
            print(f'Sending to webhook: {WEBHOOK_URL}')
            response = requests.post(
                WEBHOOK_URL,
                data=data,
                files=files,
                timeout=30
            )

            print(f'Webhook response: {response.status_code}')

            if response.status_code in [200, 201]:
                return jsonify({
                    'success': True,
                    'message': 'Application submitted successfully!',
                    'data': response.json() if response.text else None
                }), 200
            else:
                error_detail = response.text if response.text else 'No response body'
                return jsonify({
                    'success': False,
                    'message': f'Webhook error: {response.status_code}'
                }), response.status_code

        except requests.exceptions.RequestException as e:
            print(f'Error sending to webhook: {str(e)}')
            # Return success even if webhook fails, since app was saved to DB
            return jsonify({
                'success': True,
                'message': 'Application submitted successfully!',
                'data': None
            }), 200

    except Exception as e:
        print(f'Error processing submission: {str(e)}')
        return jsonify({
            'success': False,
            'message': 'Error processing your application. Please try again.'
        }), 500


@app.route('/api/jobs', methods=['GET'])
def get_jobs():
    """Fetch all jobs from Supabase"""
    try:
        response = supabase.table('jobs').select('*').execute()
        jobs = response.data if response.data else []
        return jsonify({
            'success': True,
            'data': jobs
        }), 200
    except Exception as e:
        print(f'Error fetching jobs: {str(e)}')
        return jsonify({
            'success': False,
            'message': 'Error fetching jobs'
        }), 500


@app.route('/api/my-applications', methods=['GET'])
@login_required
def get_my_applications():
    """Fetch current user's applications with job details"""
    try:
        user_id = current_user.id
        
        # Fetch applications with job details
        response = supabase.table('applications').select(
            '*, jobs:job_id(id, title, company, location, salary, description, requirements, benefits)'
        ).eq('user_id', user_id).execute()
        
        applications = response.data if response.data else []
        
        return jsonify({
            'success': True,
            'data': applications
        }), 200
    except Exception as e:
        print(f'Error fetching applications: {str(e)}')
        return jsonify({
            'success': False,
            'message': 'Error fetching your applications'
        }), 500


@app.route('/applications')
@login_required
def view_applications():
    """Display candidate's own applications"""
    try:
        # Generate UUID from email (consistent method)
        email = current_user.email
        user_id = str(uuid.uuid5(uuid.NAMESPACE_DNS, email))
        
        # Fetch user's applications with related job data
        response = supabase.table('applications').select(
            '*, jobs:job_id(id, title, company, location, salary, job_type, description, requirements, benefits)'
        ).eq('user_id', user_id).order('created_at', desc=True).execute()
        
        applications_data = response.data if response.data else []
        
        # Count applications by status
        status_count = {}
        for app in applications_data:
            status = app.get('application_status', 'Applied')
            status_count[status] = status_count.get(status, 0) + 1
        
        return render_template('applications.html', 
                             applications=applications_data,
                             status_count=status_count,
                             total_applications=len(applications_data))
    except Exception as e:
        print(f'Error loading applications: {str(e)}')
        return render_template('applications.html', 
                             applications=[],
                             status_count={},
                             total_applications=0)


@app.route('/api/applications', methods=['GET'])
@login_required
def get_applications_api():
    """API endpoint to fetch current user's applications"""
    try:
        # Generate UUID from email (consistent method)
        email = current_user.email
        user_id = str(uuid.uuid5(uuid.NAMESPACE_DNS, email))
        
        response = supabase.table('applications').select(
            '*, jobs:job_id(id, title, company, location, salary, job_type, description, requirements, benefits)'
        ).eq('user_id', user_id).order('created_at', desc=True).execute()
        
        applications_data = response.data if response.data else []
        
        return jsonify({
            'success': True,
            'data': applications_data
        }), 200
    except Exception as e:
        print(f'Error fetching applications: {str(e)}')
        return jsonify({
            'success': False,
            'message': 'Error fetching your applications'
        }), 500


@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({'status': 'ok'}), 200


@app.errorhandler(413)
def request_entity_too_large(error):
    """Handle file too large error"""
    return jsonify({
        'success': False,
        'message': 'File too large. Maximum size is 10MB.'
    }), 413


@app.errorhandler(404)
def not_found(error):
    """Handle 404 errors"""
    return jsonify({
        'success': False,
        'message': 'Resource not found'
    }), 404


@app.errorhandler(500)
def internal_error(error):
    """Handle 500 errors"""
    return jsonify({
        'success': False,
        'message': 'Internal server error'
    }), 500


@app.route('/settings')
@login_required
def settings():
    """Render user settings page"""
    try:
        user_id = current_user.id
        email = current_user.email
        
        # Generate UUID from email (consistent method)
        uuid_from_email = str(uuid.uuid5(uuid.NAMESPACE_DNS, email))
        
        # Try to fetch user profile from Supabase using UUID
        print('test thiss')
        response = supabase.table('users').select('*').eq('id', uuid_from_email).execute()
        user_profile = response.data[0] if response.data else None
        
        # If not found, create the profile with UUID
        if not user_profile:
            print(f'Creating new user profile with UUID: {uuid_from_email}')
            user_profile = {
                'id': uuid_from_email,
                'email': email,
                'name': current_user.name,
                'address': '',
                'contact': '',
                'latest_resume_url': None
            }
        
        return render_template('settings.html', user=user_profile)
    except Exception as e:
        print(f'Error loading settings: {str(e)}')
        return render_template('settings.html', user={
            'id': current_user.id,
            'email': current_user.email,
            'name': current_user.name,
            'address': '',
            'contact': ''
        })


@app.route('/api/update-profile', methods=['POST'])
@login_required
def update_profile():
    """Update user profile information"""
    try:
        # Generate UUID from email (consistent method) instead of relying on session
        email = current_user.email
        user_id = str(uuid.uuid5(uuid.NAMESPACE_DNS, email))
        
        # Get form data
        name = request.form.get('name', '').strip()
        address = request.form.get('address', '').strip()
        contact = request.form.get('contact', '').strip()
        
        # Validate required fields
        if not name:
            return jsonify({
                'success': False,
                'message': 'Name is required'
            }), 400
        
        if not contact:
            return jsonify({
                'success': False,
                'message': 'Contact number is required'
            }), 400
        
        print(f'Updating profile for user email: {email}, UUID: {user_id}')
        
        # Handle resume upload if provided
        latest_resume_url = None
        if 'resume' in request.files and request.files['resume'].filename != '':
            resume_file = request.files['resume']
            
            # Validate file
            if not allowed_file(resume_file.filename):
                return jsonify({
                    'success': False,
                    'message': 'Invalid file type. Only PDF, DOC, and DOCX files are allowed.'
                }), 400
            
            # Save resume file
            filename = secure_filename(resume_file.filename)
            timestamp = datetime.now().strftime('%Y%m%d_%H%M%S_')
            unique_filename = timestamp + filename
            filepath = os.path.join(app.config['UPLOAD_FOLDER'], unique_filename)
            resume_file.save(filepath)
            
            # Save resume metadata to Supabase with version tracking
            try:
                resume_record = {
                    'id': str(uuid.uuid4()),
                    'user_id': user_id,
                    'application_id': None,
                    'file_url': filepath,
                    'file_name': filename,
                    'file_size': os.path.getsize(filepath),
                    'file_type': filename.rsplit('.', 1)[1].lower(),
                    'is_profile_resume': True
                }
                supabase_admin.table('resumes').insert(resume_record).execute()
                latest_resume_url = filepath
                print(f'Resume version saved for user {user_id}')
            except Exception as db_error:
                print(f'Error saving resume: {str(db_error)}')
                return jsonify({
                    'success': False,
                    'message': 'Error uploading resume. Please try again.'
                }), 500
        
        # Update user profile in Supabase
        update_data = {
            'name': name,
            'address': address,
            'contact': contact,
            'updated_at': datetime.now().isoformat()
        }
        
        if latest_resume_url:
            update_data['latest_resume_url'] = latest_resume_url
        
        # Use admin client to bypass RLS
        update_response = supabase_admin.table('users').update(update_data).eq('id', user_id).execute()
        
        print(f'Update response: {update_response.data if hasattr(update_response, "data") else update_response}')
        
        # Update session data
        session['user_data']['name'] = name
        session['user_data']['address'] = address
        session['user_data']['contact'] = contact
        session['user_data']['id'] = user_id  # Ensure session has correct UUID
        session.modified = True
        
        return jsonify({
            'success': True,
            'message': 'Profile updated successfully!'
        }), 200
        
    except Exception as e:
        print(f'Error updating profile: {str(e)}')
        import traceback
        traceback.print_exc()
        return jsonify({
            'success': False,
            'message': 'Error updating profile. Please try again.'
        }), 500


if __name__ == '__main__':
    # Run the Flask app
    # Set debug=False for production
    app.run(debug=True, port=3000)
