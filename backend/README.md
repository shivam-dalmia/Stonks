# Backend Usage Guide

This backend is structured with two main directories:

- `src/`: Contains all source code for the backend application.
- `tests/`: Contains all test code for the backend.

## Getting Started

### 1. Install Dependencies

Make sure you have Python 3.8+ installed. Install all required packages using pip:

```bash
pip install -r requirements.txt
```


### 2. Running the BigTable Emulator Locally

1. **Install Docker Desktop** if you haven't already: [https://www.docker.com/products/docker-desktop/](https://www.docker.com/products/docker-desktop/)
2. Open a terminal (PowerShell, Command Prompt, or Git Bash).
3. Run the following command to start the BigTable emulator in the background:

```powershell
docker run -p 127.0.0.1:8086:8086 --rm google/cloud-sdk gcloud beta emulators bigtable start --host-port=0.0.0.0:8086
```


### 3. Running the FastAPI Backend

Navigate to the `backend` directory and run the FastAPI app using Uvicorn or run `bash scripts/start_server.sh`:

```bash
uvicorn src.main:app --reload --host localhost --port 8000
```

This will start the backend at `http://localhost:8000/`.

You can access:
- The root endpoint: [http://localhost:8000/](http://localhost:8000/)
- The health check: [http://localhost:8000/health](http://localhost:8000/health)
- The interactive API docs: [http://localhost:8000/docs](http://localhost:8000/docs)


### 4. Setting up Secrets



To run the backend, you need to set up the `secrets` directory and a `.env` file:

#### a. Secrets Directory
Create a folder named `secrets` inside the `backend` directory if it does not exist.
Add the following files to `backend/secrets/`:
	- `client_secrets.json`: Contains OAuth client credentials.
	- `service_account_secrets.json`: Contains service account credentials for accessing external APIs.
Example structure:

	backend/
	  secrets/
		client_secrets.json
		service_account_secrets.json

> **Note:** These files should be obtained from the secure team communication channel. Do not commit them to version control.

#### b. .env File
Create a `.env` file in the `backend` directory to store environment variables (e.g., API keys, database URLs).
Example `.env` file:

	# Auth Settings
	GOOGLE_CLIENT_ID="your_google_client_id"
	GOOGLE_CLIENT_SECRET="your_google_client_secret"
	SESSION_SECRET="your_session_secret"
	CLIENT_SECRETS_FILE="secrets/client_secrets.json"
	SCOPES="openid;https://www.googleapis.com/auth/userinfo.email;https://www.googleapis.com/auth/userinfo.profile"

	# Database Settings
	DB_TYPE="real" # Set to either "emulator" or "real"
	PROJECT_ID="rice-comp-539-spring-2022"
	INSTANCE_ID="stonks2025"
	BIGTABLE_EMULATOR_HOST="localhost:8086"

> **Note:** Update the `.env` file with your actual secrets. Do not commit this file to version control.


### 5. Running Tests

Tests are in the `tests/` directory. To run all tests from the backend root, use:

```bash
pytest tests
```

NOTE: On Windows, you may need to use git bash instead of powershell.

Ensure you have all dependencies installed (see requirements.txt) and that you are using the correct Python environment.


## Notes
- Keep all application logic in `src/`.
- Keep all test code in `tests/`.
- Update `requirements.txt` when adding new dependencies.