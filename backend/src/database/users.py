from datetime import datetime, timezone
from google.cloud.bigtable.row_filters import FamilyNameRegexFilter


class UsersTable:
    def __init__(self, db_instance):
        """
        SCHEMA:
        users	USER#<google_sub>
            username, email, first_name, last_name, pfp_url, created_timestamp, last_login_timestamp
        """
        # Get the table object
        self.table = db_instance.table("users")

        # Check if the table exists
        if not self.table.exists():
            print("Creating table 'users'...")

            # Define the column family
            column_families = {
                "user_data": None,  # Default column family options are fine here
            }

            # Create the table with the defined column families
            self.table.create(column_families=column_families)
            print("Table 'users' created successfully.")

    def upsert_user(
        self,
        google_sub: str,
        email: str,
        username: str | None = None,
        pfp_url: str | None = None,
    ) -> None:
        """
        Create or update a user record in Bigtable.

        Row key: USER#<google_sub>
        Fields: username, email, pfp_url, created_timestamp, last_login_timestamp
        Access: point read or upsert on login.
        """

        row_key = f"USER#{google_sub}".encode("utf-8")
        row = self.table.direct_row(row_key)

        now = datetime.now(timezone.utc).isoformat()

        # Check if the row already exists to preserve createdTs
        existing_row = self.table.read_row(row_key)

        # Always update lastLoginTs
        row.set_cell("user_data", "last_login_timestamp", now.encode("utf-8"))

        # If new user, set createdTs + other fields
        if existing_row is None:
            row.set_cell("user_data", "created_timestamp", now.encode("utf-8"))
            row.set_cell("user_data", "email", email.encode("utf-8"))
            if username is not None:
                row.set_cell("user_data", "username", username.encode("utf-8"))
            if pfp_url is not None:
                row.set_cell("user_data", "pfp_url", pfp_url.encode("utf-8"))
        else:
            # Update fields that might have changed (email, username, pfp_url)
            row.set_cell("user_data", "email", email.encode("utf-8"))
            if username is not None:
                row.set_cell("user_data", "username", username.encode("utf-8"))
            if pfp_url is not None:
                row.set_cell("user_data", "pfp_url", pfp_url.encode("utf-8"))

        row.commit()

    def get_user(self, google_sub: str) -> dict | None:
        """
        Fetch a user record by Google sub ID.

        Row key: USER#<google_sub>
        Returns a dictionary of user fields (google_sub, username, email, pfp_url, created_timestamp,
            last_login_timestamp), or None if not found.
        """
        # Construct the row key
        row_key = f"USER#{google_sub}".encode("utf-8")

        # Use FamilyNameRegexFilter to limit the result to the 'user_data' family.
        row_filter = FamilyNameRegexFilter("user_data")

        # Read the single row using the row_filter argument
        row = self.table.read_row(row_key, filter_=row_filter)

        # Check if the row exists
        if row is None:
            return None

        # Process and decode the cell data
        user_data = {}
        # 'user_data' is the column family ID
        if "user_data" in row.cells:
            for column_qualifier, cells in row.cells["user_data"].items():
                # column_qualifier is the column name (e.g., b'email', b'username')
                # cells is a list of Cell objects, take the most recent one (cells[0])
                key = column_qualifier.decode("utf-8")
                value = cells[0].value.decode("utf-8")
                # All fields are now stored/retrieved using their actual names
                user_data[key] = value

        # Include the google_sub ID in the result for completeness
        user_data["google_sub"] = google_sub

        return user_data

    def update_user(self, google_sub: str, username: str | None = None, email: str | None = None, first_name: str | None = None, last_name: str | None = None, pfp_url: str | None = None) -> None:
        """
        Update specific user fields in Bigtable.

        Row key: USER#<google_sub>
        Fields to update: username, email, first_name, last_name, pfp_url
        """
        row_key = f"USER#{google_sub}".encode("utf-8")
        row = self.table.direct_row(row_key)

        # Only update fields that are provided (not None)
        if username is not None:
            row.set_cell("user_data", "username", username.encode("utf-8"))
        if email is not None:
            row.set_cell("user_data", "email", email.encode("utf-8"))
        if first_name is not None:
            row.set_cell("user_data", "first_name", first_name.encode("utf-8"))
        if last_name is not None:
            row.set_cell("user_data", "last_name", last_name.encode("utf-8"))
        if pfp_url is not None:
            row.set_cell("user_data", "pfp_url", pfp_url.encode("utf-8"))

        row.commit()
