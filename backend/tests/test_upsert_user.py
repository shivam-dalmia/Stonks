from backend.src.database import stonks_database
import uuid

def test_upsert_user():
	# Generate a unique google_sub for testing
	google_sub = f"testuser-{uuid.uuid4()}"
	user_data = {
		"google_sub": google_sub,
		"email": "testuser@example.com",
		"username": "Test User"
	}

	# Upsert the user using the correct signature from users.py
	stonks_database.users_table.upsert_user(
		google_sub=google_sub,
		email=user_data["email"],
		username=user_data["username"]
	)

	# Retrieve the user
	retrieved = stonks_database.users_table.get_user(google_sub)

	# Assert the user was upserted and data matches
	assert retrieved is not None, "User was not upserted!"
	assert retrieved["google_sub"] == user_data["google_sub"]
	assert retrieved["email"] == user_data["email"]
	assert retrieved["username"] == user_data["username"]