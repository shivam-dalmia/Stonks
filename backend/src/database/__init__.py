import os

from dotenv import load_dotenv
from google.cloud import bigtable
from google.oauth2 import service_account

from .users import UsersTable
from .wallets import WalletsTable
from .transactions import TransactionsTable
from .limits import LimitsTable
from .bars import BarsTable
from google.auth import default

### Load Environment ###

load_dotenv()

# Set variables from environment
mode = os.getenv("DB_TYPE")
project_id = os.getenv("PROJECT_ID")
instance_id = os.getenv("INSTANCE_ID")

# The credentials variable must be initialized before use
credentials = None

if mode == "emulator":
    os.environ["BIGTABLE_EMULATOR_HOST"] = os.getenv("BIGTABLE_EMULATOR_HOST")

elif mode == "real":
    os.environ.pop("BIGTABLE_EMULATOR_HOST", None)
    key_path = "secrets/service_account_secrets.json"
    # The credentials variable is now correctly set for "real" mode
    credentials = service_account.Credentials.from_service_account_file(key_path)

elif mode == "deploy":
    # CLIENT_SECRETS_PATH = os.environ["CLIENT_SECRETS_FILE"]
    # SERVICE_ACCOUNT_KEY_PATH = os.environ["SERVICE_ACCOUNT_KEY"]
    # credentials = service_account.Credentials.from_service_account_file(SERVICE_ACCOUNT_KEY_PATH)
    credentials, _ = default()

else:
    raise ValueError(f"Unknown DB config type: {mode}")

# Initialize the database
# Pass credentials if mode is "real", otherwise None (which is fine for emulator)
client = bigtable.Client(project=project_id, admin=True, credentials=credentials)
instance = client.instance(instance_id)


class StonksDatabase:
    def __init__(self, db_instance):
        self.users_table = UsersTable(db_instance)
        self.wallets_table = WalletsTable(db_instance)
        self.transactions_table = TransactionsTable(db_instance)
        self.bars_table = BarsTable(db_instance)
        self.limits_table = LimitsTable(db_instance)


stonks_database = StonksDatabase(instance)
